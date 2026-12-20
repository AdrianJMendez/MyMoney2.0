import type { Product } from '../../domain';
import { tokenizeText } from '../normalize';
import { matchNumber } from '../numbers';
import type { Token, TokenFilter } from '../types';

export interface ProductEntry {
  productId: string;
  words: string[];
  variants: { id: string; words: string[] }[];
}

export interface ProductMention {
  productId: string;
  variantId?: string;
  /** Undefined when the phrase only points at the product ("los pasteles"). */
  quantity?: number;
  /** Words after "de" that name no known variant ("pastel de chocolate"). */
  extraWords: string[];
  tokenStart: number;
  tokenEnd: number;
  /** The product name itself, without quantity or variant. */
  nameStart: number;
  nameEnd: number;
}

const ARTICLES_ONE = new Set(['un', 'una', 'uno']);
const POINTERS = new Set([
  'el',
  'la',
  'los',
  'las',
  'este',
  'esta',
  'estos',
  'estas',
  'ese',
  'esos',
]);
const VARIANT_LINKS = new Set(['de', 'del']);

const wordsOf = (label: string) =>
  tokenizeText(label)
    .filter((token) => token.kind !== 'symbol')
    .map((token) => token.text);

/** "pastel" also matches "pasteles"; "plato" also "platos". */
export function sameWord(said: string, expected: string): boolean {
  return said === expected || said === `${expected}s` || said === `${expected}es`;
}

export function buildProductEntries(
  products: readonly Product[],
  aliases: readonly { alias: string; productId: string }[],
): ProductEntry[] {
  const active = new Map(products.filter((p) => p.active).map((p) => [p.id, p]));
  const variantsOf = (productId: string) =>
    (active.get(productId)?.variants ?? []).map((v) => ({ id: v.id, words: wordsOf(v.name) }));
  return [
    ...products.map((p) => ({ productId: p.id, words: wordsOf(p.name) })),
    ...aliases.map((a) => ({ productId: a.productId, words: wordsOf(a.alias) })),
  ]
    .filter((entry) => active.has(entry.productId) && entry.words.length > 0)
    .map((entry) => ({ ...entry, variants: variantsOf(entry.productId) }))
    .sort((a, b) => b.words.length - a.words.length);
}

function quantityBefore(
  tokens: Token[],
  start: number,
  free: (index: number) => boolean,
): { quantity?: number; tokenStart: number } {
  const previous = tokens[start - 1];
  if (!free(start - 1) || !previous) return { tokenStart: start };
  if (previous.kind === 'word' && ARTICLES_ONE.has(previous.text)) {
    return { quantity: 1, tokenStart: start - 1 };
  }
  if (previous.kind === 'word' && POINTERS.has(previous.text)) return { tokenStart: start - 1 };

  // The number may span several words ("veinticinco", "treinta y dos"): try the longest first.
  for (let from = Math.max(0, start - 4); from < start; from++) {
    let allFree = true;
    for (let index = from; index < start; index++) allFree &&= free(index);
    const number = allFree ? matchNumber(tokens, from) : null;
    if (number && from + number.length === start && number.cents % 100 === 0) {
      return { quantity: number.cents / 100, tokenStart: from };
    }
  }
  return { tokenStart: start };
}

/** Products said in the phrase, with their quantity and variant, in order. */
export function findProducts(
  tokens: Token[],
  entries: ProductEntry[],
  isTaken: TokenFilter,
): ProductMention[] {
  const used = new Array<boolean>(tokens.length).fill(false);
  const free = (index: number) =>
    index >= 0 && index < tokens.length && !used[index] && !isTaken(index);
  const mentions: ProductMention[] = [];

  for (const entry of entries) {
    for (let start = 0; start + entry.words.length <= tokens.length; start++) {
      const fits = entry.words.every(
        (word, offset) =>
          free(start + offset) &&
          tokens[start + offset].kind === 'word' &&
          sameWord(tokens[start + offset].text, word),
      );
      if (!fits) continue;
      const nameEnd = start + entry.words.length;
      for (let index = start; index < nameEnd; index++) used[index] = true;

      const { quantity, tokenStart } = quantityBefore(tokens, start, free);
      for (let index = tokenStart; index < start; index++) used[index] = true;

      // "pasteles de tres leches": the variant follows, maybe after "de".
      let tokenEnd = nameEnd;
      let variantId: string | undefined;
      const extraWords: string[] = [];
      const afterLink = VARIANT_LINKS.has(tokens[nameEnd]?.text ?? '') ? nameEnd + 1 : nameEnd;
      for (const variant of entry.variants) {
        const { words } = variant;
        const matches = words.every(
          (word, offset) =>
            free(afterLink + offset) && sameWord(tokens[afterLink + offset]?.text ?? '', word),
        );
        if (matches) {
          variantId = variant.id;
          tokenEnd = afterLink + words.length;
          break;
        }
      }
      if (
        !variantId &&
        afterLink > nameEnd &&
        tokens[afterLink]?.kind === 'word' &&
        free(afterLink)
      ) {
        extraWords.push(tokens[afterLink].text);
      }
      for (let index = nameEnd; index < tokenEnd; index++) used[index] = true;

      mentions.push({
        productId: entry.productId,
        variantId,
        quantity,
        extraWords,
        tokenStart,
        tokenEnd,
        nameStart: start,
        nameEnd,
      });
    }
  }
  return mentions.sort((a, b) => a.tokenStart - b.tokenStart);
}
