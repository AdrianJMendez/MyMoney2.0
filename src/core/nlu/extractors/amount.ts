import type { Cents, Currency } from '../../domain';
import { matchNumber } from '../numbers';
import type { Token, TokenFilter } from '../types';

export interface AmountCandidate {
  cents: Cents;
  /** Only set when the phrase names the currency. */
  currency?: Currency;
  tokenStart: number;
  tokenEnd: number;
  /** The phrase names a currency or centavos, so this is certainly money. */
  hasMarker: boolean;
  fromWords: boolean;
  suspicious: boolean;
}

export const HNL_WORDS = new Set([
  'lempira',
  'lempiras',
  'lps',
  'lp',
  'lemp',
  'lemps',
  'hnl',
  'varo',
  'varos',
  'baro',
  'baros',
  'peso',
  'pesos',
]);
export const USD_WORDS = new Set(['dolar', 'dolares', 'usd']);
const HNL_PREFIXES = new Set(['l', 'lps', 'lp', 'hnl']);
const CENT_WORDS = new Set(['centavo', 'centavos', 'ctvs', 'cts']);

// Words that can follow an amount without turning it into a quantity ("100 en bebidas").
const NOT_A_NOUN = new Set([
  'en',
  'de',
  'del',
  'por',
  'para',
  'con',
  'a',
  'al',
  'desde',
  'hacia',
  'y',
  'e',
  'o',
  'que',
  'cada',
  'el',
  'la',
]);
// Words that introduce a price ("por 45", "una pizza de 200").
const AMOUNT_LEADS = new Set(['por', 'de', 'total', 'son', 'a']);
// Below this, a bare number followed by a noun is read as a quantity ("2 cocas").
const MIN_BARE_AMOUNT: Cents = 1000;

function isWord(token: Token | undefined, words: ReadonlySet<string>): boolean {
  return token?.kind === 'word' && words.has(token.text);
}

function isSymbol(token: Token | undefined, symbol: string): boolean {
  return token?.kind === 'symbol' && token.text === symbol;
}

/** "con 89 centavos" starting at `index`: returns the cents, or null. */
function centavosAt(tokens: Token[], index: number): number | null {
  const link = tokens[index];
  const amount = tokens[index + 1];
  if (link?.kind !== 'word' || link.text !== 'con' || amount?.kind !== 'number') return null;
  if (!/^\d{1,2}$/.test(amount.text) || !isWord(tokens[index + 2], CENT_WORDS)) return null;
  return Number(amount.text);
}

function candidateAt(tokens: Token[], index: number, isTaken: TokenFilter): AmountCandidate | null {
  const first = tokens[index];
  let cursor = index;
  let currency: Currency | undefined;
  let hasMarker = false;

  if (isSymbol(first, '$')) {
    currency = 'USD';
    cursor = index + 1;
  } else if (isWord(first, HNL_PREFIXES)) {
    cursor = isSymbol(tokens[index + 1], '.') ? index + 2 : index + 1;
    currency = 'HNL';
  }
  if (cursor !== index) {
    // A currency prefix only counts right before digits: "L. 130", "$20".
    if (tokens[cursor]?.kind !== 'number' || isTaken(cursor)) return null;
    hasMarker = true;
  }

  const number = matchNumber(tokens, cursor);
  if (!number) return null;
  let cents = number.cents;
  let end = cursor + number.length;
  for (let used = cursor; used < end; used++) {
    if (isTaken(used)) return null;
  }

  if (isWord(tokens[end], CENT_WORDS) && cents % 100 === 0) {
    // "50 centavos"
    cents /= 100;
    end += 1;
    hasMarker = true;
  } else {
    if (isWord(tokens[end], HNL_WORDS)) {
      currency ??= 'HNL';
      end += 1;
      hasMarker = true;
    } else if (isWord(tokens[end], USD_WORDS) || isSymbol(tokens[end], '$')) {
      currency = 'USD';
      end += 1;
      hasMarker = true;
    }
    const extraCents = centavosAt(tokens, end);
    if (extraCents !== null && cents % 100 === 0) {
      cents += extraCents;
      end += 3;
      hasMarker = true;
    }
  }

  return {
    cents,
    currency,
    tokenStart: index,
    tokenEnd: end,
    hasMarker,
    fromWords: number.fromWords,
    suspicious: number.suspicious,
  };
}

/** Every number in the phrase that could be an amount, in order. */
export function findAmountCandidates(tokens: Token[], isTaken: TokenFilter): AmountCandidate[] {
  const candidates: AmountCandidate[] = [];
  let index = 0;
  while (index < tokens.length) {
    const candidate = isTaken(index) ? null : candidateAt(tokens, index, isTaken);
    if (candidate) {
      candidates.push(candidate);
      index = candidate.tokenEnd;
    } else {
      index += 1;
    }
  }
  return candidates;
}

function looksLikeQuantity(
  candidate: AmountCandidate,
  tokens: Token[],
  isClaimed: TokenFilter,
): boolean {
  if (candidate.hasMarker) return false;
  if (isWord(tokens[candidate.tokenStart - 1], AMOUNT_LEADS)) return false;
  const next = tokens[candidate.tokenEnd];
  if (next?.kind !== 'word' || isClaimed(candidate.tokenEnd)) return false;
  return !NOT_A_NOUN.has(next.text);
}

/**
 * Separates amounts from quantities ("dos boletas", "3 cocas").
 * `isClaimed` marks tokens that belong to an account or a date, which are not nouns
 * being counted.
 */
export function selectAmounts(
  candidates: AmountCandidate[],
  tokens: Token[],
  isClaimed: TokenFilter,
): AmountCandidate[] {
  const amounts = candidates.filter(
    (candidate) => !looksLikeQuantity(candidate, tokens, isClaimed),
  );
  if (amounts.length > 0) return amounts;
  // Nothing is clearly money: accept digits big enough to be a price ("200 pizza").
  return candidates.filter(
    (candidate) => !candidate.fromWords && candidate.cents >= MIN_BARE_AMOUNT,
  );
}

/** Connectors right before an amount ("por total de 1059") that add nothing to the note. */
export function amountLeadStart(tokens: Token[], tokenStart: number, isTaken: TokenFilter): number {
  const leads = new Set([...AMOUNT_LEADS, 'un']);
  let start = tokenStart;
  while (start > 0 && !isTaken(start - 1) && isWord(tokens[start - 1], leads)) start -= 1;
  return start;
}
