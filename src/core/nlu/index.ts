import type { Cents, Product } from '../domain';
import { expenseDestinations, openEvents, suggestEvent } from '../events';
import type { PeriodKind } from '../reports/periods';
import { priceLine } from '../sales/pricing';
import {
  buildAliasEntries,
  extractAccounts,
  type AccountMention,
  type AliasEntry,
} from './extractors/account';
import { findAmountCandidates, selectAmounts, type AmountCandidate } from './extractors/amount';
import { extractDate } from './extractors/date';
import { extractFuture, type FutureMatch } from './extractors/future';
import { buildNameEntries, findNames, type NameEntry, type NameMatch } from './extractors/names';
import {
  buildProductEntries,
  findProducts,
  sameWord,
  type ProductEntry,
  type ProductMention,
} from './extractors/products';
import { classify } from './intent';
import {
  COST_VERBS,
  DELIVERY_VERBS,
  EVENT_CLOSE_VERBS,
  EVENT_START_VERBS,
  EVENT_WORD,
  EXPENSE_VERBS,
  FULL_WORDS,
  HALF_WORDS,
  ORDER_VERBS,
  PAYMENT_NOUNS,
  PAYMENT_VERBS,
  PERIOD_WORDS,
  PRODUCT_NEW_VERBS,
  SALE_VERBS,
  STOPWORDS,
} from './lexicon.es-HN';
import { tokenizeText } from './normalize';
import type {
  DeliveryDraft,
  Draft,
  EventCommandDraft,
  EventPriceDraft,
  ExpenseDraft,
  LineDraft,
  ParseContext,
  ParseResult,
  PaymentDraft,
  PendingSale,
  ProductCostDraft,
  ProductNewDraft,
  QueryDraft,
  Question,
  SaleDraft,
  Token,
  WriteOffDraft,
} from './types';

export * from './types';
export { classify } from './intent';

/** Words that are never a misspelled account name. */
const VERBS = [
  SALE_VERBS,
  ORDER_VERBS,
  EXPENSE_VERBS,
  PAYMENT_VERBS,
  PAYMENT_NOUNS,
  DELIVERY_VERBS,
  EVENT_START_VERBS,
  EVENT_CLOSE_VERBS,
  PRODUCT_NEW_VERBS,
  COST_VERBS,
];
const CREDIT_WORDS = new Set([
  'fiado',
  'fiados',
  'credito',
  'debe',
  'deben',
  'pendiente',
  'pendientes',
]);
const PAID_WORDS = new Set(['pagaron', 'pago', 'pagamos', 'cancelaron', 'cancelo']);
const PROFIT_WORDS = new Set([
  'ganamos',
  'ganado',
  'ganancia',
  'ganancias',
  'utilidad',
  'utilidades',
]);
const ORDER_WORDS = new Set(['pedido', 'pedidos', 'encargo', 'encargos', 'entregas', 'entregar']);
const OWE_WORDS = new Set(['debe', 'deben', 'debemos', 'deuda', 'deudas', 'fiado']);
const UNIT_LEADS = new Set(['de', 'a', 'en', 'cada']);
const TOTAL_LEADS = new Set(['por', 'total', 'son']);

interface Prepared {
  aliases: AliasEntry[];
  products: ProductEntry[];
  names: NameEntry[];
  keywords: Map<string, string>;
  protectedWords: Set<string>;
}

// The context is immutable, so its lookup tables are built once per context.
const preparedCache = new WeakMap<ParseContext, Prepared>();

const EVENT_ORDER = { active: 0, planned: 1, closed: 2 } as const;

function prepare(ctx: ParseContext): Prepared {
  const cached = preparedCache.get(ctx);
  if (cached) return cached;
  // Active events first, so "Navidad" is this year's and not last year's.
  const events = [...ctx.events].sort(
    (a, b) => EVENT_ORDER[a.status] - EVENT_ORDER[b.status] || b.startsOn.localeCompare(a.startsOn),
  );
  const names = buildNameEntries([
    ...ctx.customers.map((c) => ({ id: `c:${c.id}`, name: c.name })),
    ...ctx.suppliers.map((s) => ({ id: `s:${s.id}`, name: s.name })),
    ...ctx.places.map((p) => ({ id: `p:${p.name}`, name: p.name })),
    ...events.map((e) => ({ id: `e:${e.id}`, name: e.name })),
  ]);
  const products = buildProductEntries(ctx.products, ctx.productAliases);
  const keywords = new Map(
    ctx.keywords.map((k) => [tokenizeText(k.keyword)[0]?.text ?? '', k.categoryId]),
  );
  const protectedWords = new Set<string>([
    ...STOPWORDS,
    ...keywords.keys(),
    ...products.flatMap((p) => p.words),
    ...names.flatMap((n) => n.words),
    ...VERBS.flatMap((set) => [...set]),
  ]);
  const prepared: Prepared = {
    aliases: buildAliasEntries(ctx.accounts, ctx.aliases),
    products,
    names,
    keywords,
    protectedWords,
  };
  preparedCache.set(ctx, prepared);
  return prepared;
}

/** "Cuentavac", "tarjetabac": dictation glues the qualifier to the account name (F-01). */
function splitGlued(text: string): string {
  return text.replace(/(^|[^\p{L}])(cuenta|tarjeta)(?=\p{L}{3,})/giu, '$1$2 ');
}

/** Everything found in the phrase, each token used by one field at most. */
interface Found {
  tokens: Token[];
  original: string;
  future: FutureMatch | null;
  past: string | undefined;
  customers: NameMatch[];
  suppliers: NameMatch[];
  places: NameMatch[];
  events: NameMatch[];
  outsideEvent: boolean;
  products: ProductMention[];
  accounts: AccountMention[];
  candidates: AmountCandidate[];
  amounts: AmountCandidate[];
}

function extract(text: string, ctx: ParseContext, prepared: Prepared): Found {
  const tokens = tokenizeText(splitGlued(text));
  const used = new Array<boolean>(tokens.length).fill(false);
  const isTaken = (index: number) => used[index] === true;
  const claim = (start: number, end: number) => {
    for (let index = start; index < end; index++) used[index] = true;
  };

  const future = extractFuture(tokens, ctx.today, isTaken);
  if (future) claim(future.tokenStart, future.tokenEnd);
  const past = extractDate(tokens, ctx.today, isTaken);
  if (past) claim(past.tokenStart, past.tokenEnd);

  const names = findNames(tokens, prepared.names, isTaken);
  names.forEach((name) => claim(name.tokenStart, name.tokenEnd));
  const named = (prefix: string) =>
    names
      .filter((name) => name.id.startsWith(prefix))
      .map((name) => ({ ...name, id: name.id.slice(prefix.length) }));

  // "fuera del evento"
  let outsideEvent = false;
  tokens.forEach((token, index) => {
    if (token.text !== 'fuera') return;
    const link = ['de', 'del'].includes(tokens[index + 1]?.text ?? '') ? 1 : 0;
    const word = index + 1 + link + (tokens[index + 1 + link]?.text === 'los' ? 1 : 0);
    if (tokens[word]?.text.startsWith(EVENT_WORD)) {
      outsideEvent = true;
      claim(index, word + 1);
    }
  });

  const products = findProducts(tokens, prepared.products, isTaken);
  products.forEach((p) => claim(p.tokenStart, p.tokenEnd));

  const accounts = extractAccounts(tokens, prepared.aliases, isTaken, (word) =>
    prepared.protectedWords.has(word),
  );
  accounts.forEach((a) => claim(a.tokenStart, a.tokenEnd));

  const candidates = findAmountCandidates(tokens, isTaken);
  const amounts = selectAmounts(candidates, tokens, isTaken);

  return {
    tokens,
    original: text,
    future,
    past: past?.date,
    customers: named('c:'),
    suppliers: named('s:'),
    places: named('p:'),
    events: named('e:'),
    outsideEvent,
    products,
    accounts,
    candidates,
    amounts,
  };
}

function hasWord(found: Found, words: ReadonlySet<string>): boolean {
  return found.tokens.some((token) => token.kind === 'word' && words.has(token.text));
}

function confidenceOf(questions: Question[], found: Found, amount?: AmountCandidate): number {
  let score = 1 - 0.25 * questions.length;
  if (found.accounts.some((a) => a.fuzzy)) score -= 0.1;
  if (amount?.suspicious) score -= 0.1;
  return Math.max(0.1, Math.round(score * 100) / 100);
}

function accountOf(
  found: Found,
  ctx: ParseContext,
  fallback: string | undefined,
): string | undefined {
  const mention = found.accounts[0];
  if (!mention) return fallback;
  if (mention.accountId) return mention.accountId;
  // "el banco": the only bank account, if there is one.
  const banks = ctx.accounts.filter((a) => !a.archived && a.type === 'bank');
  return banks.length === 1 ? banks[0].id : fallback;
}

function productById(ctx: ParseContext, id: string): Product | undefined {
  return ctx.products.find((p) => p.id === id);
}

/** The pending sales that the customer and products said in the phrase point to. */
function matchingSales(found: Found, sales: PendingSale[], amount?: Cents): PendingSale[] {
  const customerId = found.customers[0]?.id;
  let matches = sales.filter((sale) => customerId === undefined || sale.customerId === customerId);
  if (found.products.length > 0) {
    matches = matches.filter((sale) =>
      found.products.every((mention) =>
        sale.lines.some(
          (line) =>
            line.productId === mention.productId &&
            (mention.quantity === undefined || line.quantity === mention.quantity),
        ),
      ),
    );
  }
  if (matches.length > 1 && amount !== undefined) {
    const exact = matches.filter((sale) => sale.due === amount);
    if (exact.length === 1) return exact;
  }
  return matches;
}

function saleQuestion(matches: PendingSale[]): Question[] {
  return matches.length === 1 ? [] : [{ field: 'sale', options: matches.map((s) => s.id) }];
}

function chosenEvent(found: Found, ctx: ParseContext, productIds: string[]): string | undefined {
  if (found.outsideEvent) return undefined;
  const named = found.events[0]?.id;
  if (named) return named;
  return suggestEvent({
    open: openEvents(ctx.events),
    productIds,
    eventPrices: ctx.eventPrices,
    lastUsedEventId: ctx.lastUsedEventId,
  });
}

// ---------------------------------------------------------------------------------------------
// Sales

interface PlannedLine {
  start: number;
  product?: Product;
  mention?: ProductMention;
  productName?: string;
  quantity: number;
  amount?: AmountCandidate;
}

/** "2 tamales" when "tamal" is not in the catalog (RF-24). */
function unknownProducts(found: Found): PlannedLine[] {
  const { tokens } = found;
  return found.candidates
    .filter((c) => !found.amounts.includes(c) && c.cents % 100 === 0)
    .flatMap((c) => {
      const next = tokens[c.tokenEnd];
      if (next?.kind !== 'word' || STOPWORDS.has(next.text)) return [];
      return [
        {
          start: c.tokenStart,
          productName: found.original.slice(next.start, next.end),
          quantity: c.cents / 100,
        },
      ];
    });
}

/** "2 nos los pagaron": how many units of the sale were paid now (G-28). */
function paidUnits(found: Found): number | undefined {
  const { tokens } = found;
  for (const candidate of found.candidates) {
    if (found.amounts.includes(candidate) || candidate.cents % 100 !== 0) continue;
    const after = tokens.slice(candidate.tokenEnd, candidate.tokenEnd + 3);
    if (after.some((t) => PAID_WORDS.has(t.text))) return candidate.cents / 100;
  }
  return undefined;
}

function buildSales(found: Found, ctx: ParseContext): SaleDraft[] {
  const lines: PlannedLine[] = found.products.map((mention) => ({
    start: mention.tokenStart,
    mention,
    product: productById(ctx, mention.productId),
    quantity: mention.quantity ?? 1,
  }));
  if (lines.length === 0) lines.push(...unknownProducts(found));
  if (lines.length === 0) lines.push({ start: 0, quantity: 1 });
  lines.sort((a, b) => a.start - b.start);

  // Each spoken price goes to the product said right before it.
  for (const amount of found.amounts) {
    const owner =
      [...lines].reverse().find((line) => line.start < amount.tokenStart && !line.amount) ??
      lines.find((line) => !line.amount);
    if (owner) owner.amount = amount;
  }

  const customer = found.customers[0];
  const isOrder = hasWord(found, ORDER_VERBS) || found.future?.role === 'deliver';
  const dueOn = found.future?.role === 'due' ? found.future.date : undefined;
  const credit = dueOn !== undefined || hasWord(found, CREDIT_WORDS);
  const split = paidUnits(found);
  const accountId = accountOf(found, ctx, ctx.defaults.incomeAccountId);
  const soldOn = found.past ?? ctx.today;

  return lines.map((line) => {
    const questions: Question[] = [];
    const eventId = chosenEvent(found, ctx, line.product ? [line.product.id] : []);
    const draftLine: LineDraft = { quantity: line.quantity };
    let total: Cents | undefined;

    const spoken = line.amount;
    const lead = spoken ? found.tokens[spoken.tokenStart - 1]?.text : undefined;
    const asTotal =
      spoken !== undefined &&
      (TOTAL_LEADS.has(lead ?? '') || (!UNIT_LEADS.has(lead ?? '') && line.quantity > 1));
    const spokenUnitPrice =
      spoken === undefined
        ? undefined
        : asTotal
          ? Math.round(spoken.cents / line.quantity)
          : spoken.cents;

    if (line.product && line.mention) {
      const { product, mention } = line;
      draftLine.productId = product.id;
      draftLine.variantId = mention.variantId;
      const query = {
        product,
        quantity: line.quantity,
        variantId: mention.variantId,
        eventId,
        eventPrices: ctx.eventPrices,
        spokenUnitPrice,
      };
      let priced = priceLine(query);
      if (!priced.ok && priced.error === 'variant-required') {
        questions.push({ field: 'variant', options: product.variants.map((v) => v.id) });
        priced = priceLine({ ...query, product: { ...product, variants: [] } });
      }
      if (priced.ok) {
        draftLine.unitPrice = priced.value.unitPrice;
        draftLine.priceSource = priced.value.source;
        draftLine.variantId ??= priced.value.variantId;
        total = asTotal && spoken ? spoken.cents : priced.value.total;
      }
    } else {
      if (line.productName) draftLine.productName = line.productName;
      questions.push({
        field: 'product',
        options: ctx.products.filter((p) => p.active).map((p) => p.id),
      });
      if (spokenUnitPrice !== undefined) {
        draftLine.unitPrice = spokenUnitPrice;
        draftLine.priceSource = 'spoken';
        total = asTotal && spoken ? spoken.cents : spokenUnitPrice * line.quantity;
      }
    }

    let paidAmount: Cents | undefined;
    if (split !== undefined && split < line.quantity && draftLine.unitPrice !== undefined) {
      paidAmount = split * draftLine.unitPrice;
      questions.push({ field: 'split', options: [String(split), String(line.quantity - split)] });
    } else if (isOrder || credit) {
      paidAmount = 0;
    } else {
      paidAmount = total;
    }
    const unpaid = isOrder || credit || split !== undefined;
    if (unpaid && !customer) {
      questions.push({ field: 'customer', options: ctx.customers.map((c) => c.id) });
    }

    const draft: SaleDraft = {
      kind: 'sale',
      rawText: found.original,
      confidence: confidenceOf(questions, found, spoken),
      questions,
      lines: [draftLine],
      soldOn,
      isOrder,
    };
    if (total !== undefined) draft.total = total;
    if (accountId) draft.accountId = accountId;
    if (eventId) draft.eventId = eventId;
    if (customer) draft.customerId = customer.id;
    if (isOrder && found.future?.role === 'deliver') draft.deliverOn = found.future.date;
    if (dueOn) draft.dueOn = dueOn;
    if (paidAmount !== undefined) draft.paidAmount = paidAmount;
    return draft;
  });
}

// ---------------------------------------------------------------------------------------------
// Expenses

function categoryOf(found: Found, prepared: Prepared): string | undefined {
  for (const token of found.tokens) {
    if (token.kind !== 'word') continue;
    for (const [keyword, categoryId] of prepared.keywords) {
      if (sameWord(token.text, keyword)) return categoryId;
    }
  }
  return undefined;
}

function encodeDestination(destination: ReturnType<typeof expenseDestinations>[number]): string {
  switch (destination.kind) {
    case 'product':
      return `product:${destination.eventId}:${destination.productId}`;
    case 'event-general':
      return `event-general:${destination.eventId}`;
    case 'event':
      return `event:${destination.eventId}`;
    case 'outside':
      return 'outside';
  }
}

function mainAmount(found: Found): AmountCandidate | undefined {
  return found.amounts.find((a) => a.hasMarker) ?? found.amounts[0];
}

function buildExpense(found: Found, ctx: ParseContext, prepared: Prepared): ExpenseDraft {
  const questions: Question[] = [];
  const amount = mainAmount(found);
  const categoryId = categoryOf(found, prepared);
  const productId = found.products[0]?.productId;
  const open = openEvents(ctx.events);
  const eventDefault = ctx.categories.find((c) => c.id === categoryId)?.eventDefault;

  const draft: ExpenseDraft = {
    kind: 'expense',
    rawText: found.original,
    confidence: 1,
    questions,
    spentOn: found.past ?? ctx.today,
  };
  if (amount) draft.amount = amount.cents;
  else questions.push({ field: 'amount', options: [] });
  const accountId = accountOf(found, ctx, ctx.defaults.expenseAccountId);
  if (accountId) draft.accountId = accountId;
  if (categoryId) draft.categoryId = categoryId;
  if (found.places[0]) draft.place = found.places[0].name;
  if (found.suppliers[0]) draft.supplierId = found.suppliers[0].id;
  if (productId) draft.productId = productId;

  if (found.outsideEvent || open.length === 0 || (!productId && eventDefault === 'outside')) {
    draft.destination = 'outside';
  } else {
    const eventId = chosenEvent(found, ctx, productId ? [productId] : []);
    if (eventId) draft.eventId = eventId;
    if (productId) draft.destination = 'product';
    else if (eventDefault === 'general') draft.destination = 'event-general';
    else {
      // RF-25b: one tap to say what the expense was for.
      const options = expenseDestinations({
        open,
        eventId,
        products: ctx.products,
        eventPrices: ctx.eventPrices,
      }).map(encodeDestination);
      questions.push({ field: 'destination', options });
    }
  }
  draft.confidence = confidenceOf(questions, found, amount);
  return draft;
}

// ---------------------------------------------------------------------------------------------
// Payments, write-offs and deliveries

function buildPayment(found: Found, ctx: ParseContext): PaymentDraft {
  const amount = mainAmount(found);
  const matches = matchingSales(
    found,
    ctx.pendingSales.filter((s) => s.due > 0),
    amount?.cents,
  );
  const sale = matches.length === 1 ? matches[0] : undefined;
  const questions = saleQuestion(matches);

  let cents = amount?.cents;
  if (cents === undefined && sale && hasWord(found, FULL_WORDS)) cents = sale.due;
  if (cents === undefined && sale && hasWord(found, HALF_WORDS)) {
    cents = Math.min(sale.due, Math.round(sale.total / 2));
  }
  if (cents === undefined) questions.push({ field: 'amount', options: [] });

  const draft: PaymentDraft = {
    kind: 'payment',
    rawText: found.original,
    confidence: confidenceOf(questions, found, amount),
    questions,
    paidOn: found.past ?? ctx.today,
    settles: sale !== undefined && cents !== undefined && cents >= sale.due,
  };
  if (cents !== undefined) draft.amount = cents;
  if (sale) draft.saleId = sale.id;
  const customerId = found.customers[0]?.id ?? sale?.customerId;
  if (customerId) draft.customerId = customerId;
  const accountId = accountOf(found, ctx, ctx.defaults.incomeAccountId);
  if (accountId) draft.accountId = accountId;
  return draft;
}

function buildWriteOff(found: Found, ctx: ParseContext): WriteOffDraft {
  const amount = mainAmount(found);
  const matches = matchingSales(
    found,
    ctx.pendingSales.filter((s) => s.due > 0),
  );
  const sale = matches.length === 1 ? matches[0] : undefined;
  const questions = saleQuestion(matches);
  const draft: WriteOffDraft = {
    kind: 'write-off',
    rawText: found.original,
    confidence: confidenceOf(questions, found, amount),
    questions,
  };
  if (sale) draft.saleId = sale.id;
  const cents = amount?.cents ?? sale?.due;
  if (cents !== undefined) draft.amount = cents;
  const customerId = found.customers[0]?.id ?? sale?.customerId;
  if (customerId) draft.customerId = customerId;
  return draft;
}

function buildDelivery(found: Found, ctx: ParseContext): DeliveryDraft {
  const matches = matchingSales(
    found,
    ctx.pendingSales.filter((s) => !s.delivered),
  );
  const sale = matches.length === 1 ? matches[0] : undefined;
  const questions = saleQuestion(matches);
  const draft: DeliveryDraft = {
    kind: 'delivery',
    rawText: found.original,
    confidence: confidenceOf(questions, found),
    questions,
  };
  if (sale) draft.saleId = sale.id;
  const customerId = found.customers[0]?.id ?? sale?.customerId;
  if (customerId) draft.customerId = customerId;
  return draft;
}

// ---------------------------------------------------------------------------------------------
// Events and products

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The free words of the phrase after its verb, as said: the name of something new. */
function spokenName(found: Found, from: number, to = found.tokens.length): string | undefined {
  const words = found.tokens
    .slice(from, to)
    .filter((t) => t.kind !== 'symbol' && t.text !== EVENT_WORD)
    .filter((t, index, all) => !(index === 0 && STOPWORDS.has(t.text)) && all.length > 0);
  while (words.length > 0 && STOPWORDS.has(words[0].text)) words.shift();
  if (words.length === 0) return undefined;
  return capitalize(found.original.slice(words[0].start, words[words.length - 1].end));
}

function verbIndex(found: Found, verbs: ReadonlySet<string>): number {
  return found.tokens.findIndex((t) => verbs.has(t.text));
}

function buildEventCommand(
  found: Found,
  ctx: ParseContext,
  kind: 'event-start' | 'event-close',
): EventCommandDraft {
  const questions: Question[] = [];
  const draft: EventCommandDraft = { kind, rawText: found.original, confidence: 1, questions };
  let eventId = found.events[0]?.id;
  const candidates = ctx.events.filter((e) =>
    kind === 'event-close' ? e.status === 'active' : e.status === 'planned',
  );
  if (!eventId && candidates.length === 1) eventId = candidates[0].id;
  if (eventId) draft.eventId = eventId;
  else {
    const name =
      kind === 'event-start'
        ? spokenName(found, verbIndex(found, EVENT_START_VERBS) + 1)
        : undefined;
    if (name) draft.eventName = name;
    else questions.push({ field: 'event', options: candidates.map((e) => e.id) });
  }
  draft.confidence = confidenceOf(questions, found);
  return draft;
}

function buildEventPrice(found: Found, ctx: ParseContext): EventPriceDraft {
  const questions: Question[] = [];
  const amount = mainAmount(found);
  const mention = found.products[0];
  const open = openEvents(ctx.events);
  const eventId = found.events[0]?.id ?? (open.length === 1 ? open[0].id : undefined);
  if (!eventId) questions.push({ field: 'event', options: open.map((e) => e.id) });
  if (!mention) questions.push({ field: 'product', options: ctx.products.map((p) => p.id) });
  if (!amount) questions.push({ field: 'amount', options: [] });
  const draft: EventPriceDraft = {
    kind: 'event-price',
    rawText: found.original,
    confidence: confidenceOf(questions, found, amount),
    questions,
  };
  if (eventId) draft.eventId = eventId;
  if (mention) draft.productId = mention.productId;
  if (mention?.variantId) draft.variantId = mention.variantId;
  if (amount) draft.price = amount.cents;
  return draft;
}

function buildProductNew(found: Found, ctx: ParseContext): ProductNewDraft {
  const questions: Question[] = [];
  const amount = mainAmount(found);
  const mention = found.products[0];
  const product = mention && productById(ctx, mention.productId);
  let name: string | undefined;
  let variantOf: string | undefined;

  if (product && mention && mention.extraWords.length > 0) {
    // "el pastel de chocolate": a new flavor that may become a variant (RF-20a).
    const { tokens } = found;
    const last = tokens[mention.nameEnd + mention.extraWords.length];
    name = `${product.name} ${found.original.slice(tokens[mention.nameEnd].start, last.end)}`;
    variantOf = product.id;
  } else {
    const end = amount ? amount.tokenStart - 1 : found.tokens.length;
    name = spokenName(found, verbIndex(found, PRODUCT_NEW_VERBS) + 1, Math.max(0, end));
  }
  if (!amount) questions.push({ field: 'amount', options: [] });
  const draft: ProductNewDraft = {
    kind: 'product-new',
    rawText: found.original,
    confidence: confidenceOf(questions, found, amount),
    questions,
    name: name ?? '',
  };
  if (amount) draft.price = amount.cents;
  if (variantOf) draft.variantOf = variantOf;
  return draft;
}

function buildProductCost(found: Found, ctx: ParseContext): ProductCostDraft {
  const questions: Question[] = [];
  const amount = mainAmount(found);
  const mention = found.products[0];
  if (!mention) questions.push({ field: 'product', options: ctx.products.map((p) => p.id) });
  if (!amount) questions.push({ field: 'amount', options: [] });
  const draft: ProductCostDraft = {
    kind: 'product-cost',
    rawText: found.original,
    confidence: confidenceOf(questions, found, amount),
    questions,
  };
  if (mention) draft.productId = mention.productId;
  if (mention?.variantId) draft.variantId = mention.variantId;
  if (amount) draft.avgUnitCost = amount.cents;
  return draft;
}

// ---------------------------------------------------------------------------------------------
// Questions

function buildQuery(found: Found, ctx: ParseContext): QueryDraft | null {
  const base = { kind: 'query' as const, rawText: found.original, confidence: 1, questions: [] };
  const words = found.tokens.map((t) => t.text);

  if (hasWord(found, PROFIT_WORDS)) {
    const period = words.map((w) => PERIOD_WORDS.get(w)).find((p): p is PeriodKind => !!p);
    return period ? { ...base, query: 'profit', period } : { ...base, query: 'profit' };
  }
  if (hasWord(found, ORDER_WORDS)) {
    return { ...base, query: 'orders-on', date: found.future?.date ?? found.past ?? ctx.today };
  }
  if (hasWord(found, OWE_WORDS)) {
    const customerId = found.customers[0]?.id;
    return customerId
      ? { ...base, query: 'customer-balance', customerId }
      : { ...base, query: 'who-owes' };
  }
  if (words.some((w) => w.startsWith('vend'))) {
    const eventId = chosenEvent(found, ctx, []);
    return eventId ? { ...base, query: 'event-sales', eventId } : { ...base, query: 'event-sales' };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------

/**
 * Turns a dictated or typed phrase into drafts for the save card. Pure, deterministic and
 * synchronous: no network and no models. Nothing is saved here; the card always confirms.
 */
export function parse(text: string, ctx: ParseContext): ParseResult {
  const prepared = prepare(ctx);
  const found = extract(text, ctx, prepared);
  if (found.tokens.length === 0) return { drafts: [] };

  const unknown: Draft = { kind: 'unknown', rawText: text, confidence: 0, questions: [] };
  const kind = classify(found.tokens, text);
  switch (kind) {
    case 'sale':
      return { drafts: buildSales(found, ctx) };
    case 'expense':
      return { drafts: [buildExpense(found, ctx, prepared)] };
    case 'payment':
      return { drafts: [buildPayment(found, ctx)] };
    case 'write-off':
      return { drafts: [buildWriteOff(found, ctx)] };
    case 'delivery':
      return { drafts: [buildDelivery(found, ctx)] };
    case 'event-start':
    case 'event-close':
      return { drafts: [buildEventCommand(found, ctx, kind)] };
    case 'event-price':
      return { drafts: [buildEventPrice(found, ctx)] };
    case 'product-new':
      return { drafts: [buildProductNew(found, ctx)] };
    case 'product-cost':
      return { drafts: [buildProductCost(found, ctx)] };
    case 'not-event':
      return { drafts: [{ kind: 'not-event', rawText: text, confidence: 1, questions: [] }] };
    case 'query':
      return { drafts: [buildQuery(found, ctx) ?? unknown] };
    case 'unknown':
      return { drafts: [unknown] };
  }
}
