import {
  allocate,
  sumCents,
  type Cents,
  type DateRange,
  type Expense,
  type Payment,
  type Product,
  type Sale,
  type SaleLine,
  type WriteOff,
} from '../domain';

/** Everything the dashboards read. Deleted records are skipped everywhere. */
export interface Ledger {
  products: readonly Product[];
  sales: readonly Sale[];
  lines: readonly SaleLine[];
  payments: readonly Payment[];
  writeOffs: readonly WriteOff[];
  expenses: readonly Expense[];
}

export type Scope =
  { kind: 'business'; includeEvents: boolean } | { kind: 'event'; eventId: string };

/** The numbers of a dashboard. Profit is computed with what was collected (P-11). */
export interface Summary {
  sold: Cents;
  collected: Cents;
  /** What is still owed, as of the end of the period, on the sales of the period. */
  receivable: Cents;
  lost: Cents;
  /** Expenses that name a product. */
  assignedExpenses: Cents;
  /** Operating expenses: of the business or general to an event. Never split among products. */
  generalExpenses: Cents;
  expenses: Cents;
  profit: Cents;
}

export type CostSource = 'assigned' | 'average' | 'none';

export interface ProductResult {
  productId: string;
  units: number;
  sold: Cents;
  collected: Cents;
  cost: Cents;
  costSource: CostSource;
  profit: Cents;
}

export interface EventSummary extends Summary {
  products: ProductResult[];
}

const inRange = (day: string, { start, end }: DateRange) => day >= start && day <= end;
const ALL_TIME: DateRange = { start: '0000-01-01', end: '9999-12-31' };

function inScope(eventId: string | undefined, scope: Scope): boolean {
  if (scope.kind === 'event') return eventId === scope.eventId;
  return scope.includeEvents || eventId === undefined;
}

/** Lines, payments and write-offs grouped by their (live) sale. */
function index(ledger: Ledger) {
  const sales = new Map(ledger.sales.filter((s) => !s.deletedAt).map((s) => [s.id, s]));
  const linesBySale = new Map<string, SaleLine[]>();
  for (const line of ledger.lines) {
    if (line.deletedAt || !sales.has(line.saleId)) continue;
    linesBySale.set(line.saleId, [...(linesBySale.get(line.saleId) ?? []), line]);
  }
  const live = <T extends { saleId: string; deletedAt?: string }>(items: readonly T[]) =>
    items.filter((item) => !item.deletedAt && sales.has(item.saleId));
  return { sales, linesBySale, payments: live(ledger.payments), writeOffs: live(ledger.writeOffs) };
}

const lineAmount = (line: SaleLine): Cents => line.unitPrice * line.quantity;

export function periodSummary(ledger: Ledger, range: DateRange, scope: Scope): Summary {
  const { sales, linesBySale, payments, writeOffs } = index(ledger);
  const saleIn = (saleId: string) => inScope(sales.get(saleId)?.eventId, scope);

  const soldSales = [...sales.values()].filter(
    (s) => inScope(s.eventId, scope) && inRange(s.soldOn, range),
  );
  const sold = sumCents(
    soldSales.map((s) => sumCents((linesBySale.get(s.id) ?? []).map(lineAmount))),
  );
  const collected = sumCents(
    payments.filter((p) => saleIn(p.saleId) && inRange(p.paidOn, range)).map((p) => p.amount),
  );
  const lost = sumCents(
    writeOffs.filter((w) => saleIn(w.saleId) && inRange(w.on, range)).map((w) => w.amount),
  );
  const receivable = sumCents(
    soldSales.map((s) => {
      const total = sumCents((linesBySale.get(s.id) ?? []).map(lineAmount));
      const settled = [...payments.filter((p) => p.saleId === s.id && p.paidOn <= range.end)]
        .map((p) => p.amount)
        .concat(
          writeOffs.filter((w) => w.saleId === s.id && w.on <= range.end).map((w) => w.amount),
        );
      return Math.max(0, total - sumCents(settled));
    }),
  );

  const expenses = ledger.expenses.filter(
    (e) => !e.deletedAt && inScope(e.eventId, scope) && inRange(e.spentOn, range),
  );
  const assignedExpenses = sumCents(
    expenses.filter((e) => e.productId !== undefined).map((e) => e.amount),
  );
  const generalExpenses = sumCents(
    expenses.filter((e) => e.productId === undefined).map((e) => e.amount),
  );
  const totalExpenses = assignedExpenses + generalExpenses;

  return {
    sold,
    collected,
    receivable,
    lost,
    assignedExpenses,
    generalExpenses,
    expenses: totalExpenses,
    profit: collected - totalExpenses,
  };
}

/**
 * Units, sales and profit per product. A payment is split among the lines of its sale by
 * their amounts. In an event a product carries only its assigned expenses; without any, or
 * outside events, its average unit cost times the units sold stands in (RF-25, RF-25a).
 */
export function productBreakdown(ledger: Ledger, range: DateRange, scope: Scope): ProductResult[] {
  const { sales, linesBySale, payments } = index(ledger);
  const rows = new Map<
    string,
    { units: number; sold: Cents; collected: Cents; average: Cents; hasAverage: boolean }
  >();
  const products = new Map(ledger.products.map((p) => [p.id, p]));
  const row = (productId: string) => {
    let current = rows.get(productId);
    if (!current) {
      current = { units: 0, sold: 0, collected: 0, average: 0, hasAverage: false };
      rows.set(productId, current);
    }
    return current;
  };

  for (const sale of sales.values()) {
    if (!inScope(sale.eventId, scope) || !inRange(sale.soldOn, range)) continue;
    for (const line of linesBySale.get(sale.id) ?? []) {
      const product = products.get(line.productId);
      const unitCost =
        product?.variants.find((v) => v.id === line.variantId)?.avgUnitCost ?? product?.avgUnitCost;
      const current = row(line.productId);
      current.units += line.quantity;
      current.sold += lineAmount(line);
      if (unitCost !== undefined) {
        current.average += unitCost * line.quantity;
        current.hasAverage = true;
      }
    }
  }

  for (const payment of payments) {
    if (!inScope(sales.get(payment.saleId)?.eventId, scope) || !inRange(payment.paidOn, range))
      continue;
    const lines = linesBySale.get(payment.saleId) ?? [];
    allocate(payment.amount, lines.map(lineAmount)).forEach((part, i) => {
      row(lines[i].productId).collected += part;
    });
  }

  const assigned = new Map<string, Cents>();
  if (scope.kind === 'event') {
    for (const e of ledger.expenses) {
      if (e.deletedAt || e.productId === undefined || e.eventId !== scope.eventId) continue;
      if (!inRange(e.spentOn, range)) continue;
      assigned.set(e.productId, (assigned.get(e.productId) ?? 0) + e.amount);
      row(e.productId);
    }
  }

  return [...rows.entries()]
    .map(([productId, r]): ProductResult => {
      const own = assigned.get(productId) ?? 0;
      const costSource: CostSource = own > 0 ? 'assigned' : r.hasAverage ? 'average' : 'none';
      const cost = own > 0 ? own : r.average;
      return {
        productId,
        units: r.units,
        sold: r.sold,
        collected: r.collected,
        cost,
        costSource,
        profit: r.collected - cost,
      };
    })
    .sort((a, b) => b.sold - a.sold || a.productId.localeCompare(b.productId));
}

/** The whole event, or up to `until` to compare it with another event at the same day. */
export function eventSummary(ledger: Ledger, eventId: string, until?: string): EventSummary {
  const range = until === undefined ? ALL_TIME : { start: ALL_TIME.start, end: until };
  const scope: Scope = { kind: 'event', eventId };
  return {
    ...periodSummary(ledger, range, scope),
    products: productBreakdown(ledger, range, scope),
  };
}

/** Listed by hand: an EventSummary also carries its products, which are not compared. */
const SUMMARY_KEYS: readonly (keyof Summary)[] = [
  'sold',
  'collected',
  'receivable',
  'lost',
  'assignedExpenses',
  'generalExpenses',
  'expenses',
  'profit',
];

export interface Change {
  before: Cents;
  after: Cents;
  diff: Cents;
  /** Change in tenths of a percent (221 = 22.1 %); undefined when there was nothing before. */
  changePermille: number | undefined;
}

export function compareSummaries(before: Summary, after: Summary): Record<keyof Summary, Change> {
  const changes = {} as Record<keyof Summary, Change>;
  for (const key of SUMMARY_KEYS) {
    const diff = after[key] - before[key];
    changes[key] = {
      before: before[key],
      after: after[key],
      diff,
      changePermille:
        before[key] === 0 ? undefined : Math.round((diff * 1000) / Math.abs(before[key])),
    };
  }
  return changes;
}
