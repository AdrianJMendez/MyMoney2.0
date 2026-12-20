import type { Account, Cents, EventPrice, Product, SalesEvent } from '../domain';
import type { PeriodKind } from '../reports/periods';
import type { PriceSource } from '../sales/pricing';

export type TokenKind = 'word' | 'number' | 'symbol';

export interface Token {
  /** Normalized text: lowercase and without accents. */
  text: string;
  kind: TokenKind;
  /** Offsets in the original phrase. */
  start: number;
  end: number;
  /** Offsets in the normalized phrase, used to tell "2k" from "2 k". */
  nStart: number;
  nEnd: number;
}

/** Tells an extractor that a token already belongs to another field. */
export type TokenFilter = (index: number) => boolean;

/** A sale that still owes money or is still to be delivered: what payments and deliveries attach to. */
export interface PendingSale {
  id: string;
  customerId?: string;
  eventId?: string;
  soldOn: string;
  lines: { productId: string; variantId?: string; quantity: number }[];
  total: Cents;
  due: Cents;
  deliverOn?: string;
  delivered: boolean;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  /** What this kind of expense usually is while an event is open; absent: ask (RF-25b). */
  eventDefault?: 'general' | 'outside';
}

/** Everything the parser knows about the business. Immutable: build a new one when data changes. */
export interface ParseContext {
  /** yyyy-MM-dd, America/Tegucigalpa */
  today: string;
  accounts: Account[];
  aliases: { alias: string; accountId: string; hits: number }[];
  products: Product[];
  productAliases: { alias: string; productId: string }[];
  events: SalesEvent[];
  eventPrices: EventPrice[];
  lastUsedEventId?: string;
  customers: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  /** Where things are bought (La Colonia, Pricesmart). */
  places: { name: string }[];
  categories: ExpenseCategory[];
  keywords: { keyword: string; categoryId: string }[];
  pendingSales: PendingSale[];
  defaults: { incomeAccountId?: string; expenseAccountId?: string };
}

export type QuestionField =
  | 'variant'
  | 'quantity'
  | 'product'
  | 'customer'
  | 'destination'
  | 'sale'
  | 'amount'
  | 'split'
  | 'event';

/** Something the card asks with one tap. Codes and ids only; the wording lives in the UI. */
export interface Question {
  field: QuestionField;
  options: string[];
}

interface DraftBase {
  rawText: string;
  /** 0..1 */
  confidence: number;
  questions: Question[];
}

export interface LineDraft {
  productId?: string;
  /** The product as said, when it is not in the catalog (RF-24). */
  productName?: string;
  variantId?: string;
  quantity?: number;
  unitPrice?: Cents;
  priceSource?: PriceSource;
}

export interface SaleDraft extends DraftBase {
  kind: 'sale';
  lines: LineDraft[];
  total?: Cents;
  accountId?: string;
  eventId?: string;
  customerId?: string;
  /** A customer said by name who is not on the list yet. */
  customerName?: string;
  soldOn: string;
  isOrder: boolean;
  deliverOn?: string;
  dueOn?: string;
  /** What comes in now: the total for a counter sale, 0 for an order or credit. */
  paidAmount?: Cents;
}

export type ExpenseDestinationKind = 'product' | 'event-general' | 'outside';

export interface ExpenseDraft extends DraftBase {
  kind: 'expense';
  amount?: Cents;
  accountId?: string;
  spentOn: string;
  eventId?: string;
  productId?: string;
  destination?: ExpenseDestinationKind;
  categoryId?: string;
  place?: string;
  supplierId?: string;
}

export interface PaymentDraft extends DraftBase {
  kind: 'payment';
  amount?: Cents;
  saleId?: string;
  customerId?: string;
  accountId?: string;
  paidOn: string;
  /** The payment covers what was owed. */
  settles: boolean;
}

export interface WriteOffDraft extends DraftBase {
  kind: 'write-off';
  saleId?: string;
  customerId?: string;
  amount?: Cents;
  reason?: string;
}

export interface DeliveryDraft extends DraftBase {
  kind: 'delivery';
  saleId?: string;
  customerId?: string;
}

export interface EventCommandDraft extends DraftBase {
  kind: 'event-start' | 'event-close';
  eventId?: string;
  /** For a new event, the name as said. */
  eventName?: string;
}

export interface EventPriceDraft extends DraftBase {
  kind: 'event-price';
  eventId?: string;
  productId?: string;
  variantId?: string;
  price?: Cents;
}

export interface ProductNewDraft extends DraftBase {
  kind: 'product-new';
  name: string;
  price?: Cents;
  /** An existing product this could be a variant of (RF-20a): the owner decides on the card. */
  variantOf?: string;
}

export interface ProductCostDraft extends DraftBase {
  kind: 'product-cost';
  productId?: string;
  variantId?: string;
  avgUnitCost?: Cents;
}

/** "Esto no es del evento": moves the last record out of the event (G-22). */
export interface NotEventDraft extends DraftBase {
  kind: 'not-event';
}

export type QueryName = 'event-sales' | 'who-owes' | 'customer-balance' | 'orders-on' | 'profit';

export interface QueryDraft extends DraftBase {
  kind: 'query';
  query: QueryName;
  eventId?: string;
  customerId?: string;
  date?: string;
  period?: PeriodKind;
}

export interface UnknownDraft extends DraftBase {
  kind: 'unknown';
}

export type Draft =
  | SaleDraft
  | ExpenseDraft
  | PaymentDraft
  | WriteOffDraft
  | DeliveryDraft
  | EventCommandDraft
  | EventPriceDraft
  | ProductNewDraft
  | ProductCostDraft
  | NotEventDraft
  | QueryDraft
  | UnknownDraft;

export type DraftKind = Draft['kind'];

export interface ParseResult {
  drafts: Draft[];
}
