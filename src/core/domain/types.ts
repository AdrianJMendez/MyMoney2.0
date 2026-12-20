// Domain types: the source of truth for the business. Storage and sync columns
// (business_id, created_by, created_at, updated_at) live in infra, not here.

/** Whole cents. Never a fraction. */
export type Cents = number;
export type Currency = 'HNL' | 'USD';

export type AccountType = 'cash' | 'bank' | 'card';

/** Where money is: cash, a bank account or a card (RF-10). Its name works as an alias in phrases. */
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  archived: boolean;
}

/** Set when a record was deleted: it stays, with a trace, so sync and audits see it. */
export interface Deletable {
  deletedAt?: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  /** Absent: the variant sells at the product price. */
  price?: Cents;
  avgUnitCost?: Cents;
}

export interface Product {
  id: string;
  name: string;
  price: Cents;
  /** Average cost per unit, for profit outside events (RF-25). */
  avgUnitCost?: Cents;
  active: boolean;
  /** Optional flavors or sizes, configured by each owner (RF-20a). */
  variants: ProductVariant[];
}

export type EventStatus = 'planned' | 'active' | 'closed';

/** A named selling period, such as "Navidad 2026" (RF-30). Called SalesEvent to avoid the DOM Event. */
export interface SalesEvent {
  id: string;
  name: string;
  startsOn: string;
  endsOn?: string;
  status: EventStatus;
}

/** The price of a product, or of one variant, inside an event; the catalog stays untouched (RF-31). */
export interface EventPrice {
  eventId: string;
  productId: string;
  variantId?: string;
  price: Cents;
}

/** A sale or an order. The customer is optional: without one it is a counter sale (RF-42). */
export interface Sale extends Deletable {
  id: string;
  customerId?: string;
  eventId?: string;
  soldOn: string;
  /** Orders: the day to deliver (RF-41a). */
  deliverOn?: string;
  deliveredAt?: string;
}

export interface SaleLine extends Deletable {
  id: string;
  saleId: string;
  productId: string;
  variantId?: string;
  quantity: number;
  unitPrice: Cents;
}

/** One payment of a sale: the voucher (RF-43). */
export interface Payment extends Deletable {
  id: string;
  saleId: string;
  accountId: string;
  amount: Cents;
  paidOn: string;
}

/** What was decided not to collect (RF-43b). */
export interface WriteOff extends Deletable {
  id: string;
  saleId: string;
  amount: Cents;
  on: string;
  reason?: string;
}

/**
 * An expense. With an event and a product it is that product's cost; with an event and no
 * product it is a general (operating) expense of the event; without an event it belongs to
 * the business (RF-25a, RF-25b).
 */
export interface Expense extends Deletable {
  id: string;
  amount: Cents;
  spentOn: string;
  accountId: string;
  eventId?: string;
  productId?: string;
  categoryId?: string;
  supplierId?: string;
  note?: string;
}

export interface DateRange {
  start: string;
  end: string;
}
