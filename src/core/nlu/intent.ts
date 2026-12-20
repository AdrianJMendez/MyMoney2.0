import {
  COST_VERBS,
  DELIVERY_VERBS,
  EVENT_CLOSE_VERBS,
  EVENT_START_VERBS,
  EVENT_WORD,
  EXPENSE_VERBS,
  ORDER_VERBS,
  PAYMENT_NOUNS,
  PAYMENT_VERBS,
  PRODUCT_NEW_VERBS,
  QUESTION_WORDS,
  SALE_VERBS,
} from './lexicon.es-HN';
import type { DraftKind, Token } from './types';

const has = (tokens: Token[], words: ReadonlySet<string>) =>
  tokens.some((token) => token.kind === 'word' && words.has(token.text));

const indexOf = (tokens: Token[], text: string) =>
  tokens.findIndex((token) => token.kind === 'word' && token.text === text);

/** "no le voy a cobrar", "ya no lo vamos a cobrar": a "no" shortly before "cobrar". */
function isWriteOff(tokens: Token[]): boolean {
  const charge = indexOf(tokens, 'cobrar');
  if (charge < 0) return tokens.some((t) => t.text === 'perdido' || t.text === 'perdonamos');
  return tokens.slice(Math.max(0, charge - 6), charge).some((t) => t.text === 'no');
}

/** "esto no es del evento", "eso fue fuera del evento", with nothing else to record. */
function isNotEvent(tokens: Token[]): boolean {
  const event = indexOf(tokens, EVENT_WORD);
  if (event < 0 || tokens.some((t) => t.kind === 'number')) return false;
  const before = tokens.slice(Math.max(0, event - 4), event).map((t) => t.text);
  return before.includes('no') || before.includes('fuera');
}

/**
 * What the phrase asks to record, by its verb first and its shape second. The parser still
 * checks that the pieces each kind needs are there.
 */
export function classify(tokens: Token[], original: string): DraftKind {
  const first = tokens[0];
  if (
    original.trim().startsWith('¿') ||
    (first && QUESTION_WORDS.has(first.text) && tokens.length > 1)
  ) {
    return 'query';
  }
  if (isWriteOff(tokens)) return 'write-off';
  if (isNotEvent(tokens)) return 'not-event';
  if (has(tokens, EVENT_START_VERBS)) return 'event-start';
  if (has(tokens, EVENT_CLOSE_VERBS)) return 'event-close';
  if (has(tokens, PRODUCT_NEW_VERBS)) return 'product-new';
  if (has(tokens, SALE_VERBS) || has(tokens, ORDER_VERBS)) return 'sale';
  if (has(tokens, EXPENSE_VERBS)) return 'expense';
  if (has(tokens, PAYMENT_VERBS) || has(tokens, PAYMENT_NOUNS)) return 'payment';
  if (has(tokens, DELIVERY_VERBS)) return 'delivery';
  if (has(tokens, COST_VERBS)) return 'product-cost';
  if (indexOf(tokens, 'va') >= 0 || indexOf(tokens, 'vale') >= 0) return 'event-price';
  return 'unknown';
}
