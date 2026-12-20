import type { Token, TokenKind } from './types';

export interface NormalizedText {
  /** Lowercase, accent-free text with single spaces. */
  text: string;
  /** map[i] is the offset in the original string of normalized character i. */
  map: number[];
}

const COMBINING_MARKS = /[̀-ͯ]/g;
const WHITESPACE = /\s/;
const TOKEN_PATTERN = /[a-z]+|\d+(?:[.,]\d+)*|[^\sa-z\d]/g;

function fold(char: string): string {
  return char.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

export function normalize(original: string): NormalizedText {
  let text = '';
  const map: number[] = [];

  for (let index = 0; index < original.length; index++) {
    const char = original.charAt(index);
    if (WHITESPACE.test(char)) {
      if (text.length > 0 && !text.endsWith(' ')) {
        text += ' ';
        map.push(index);
      }
      continue;
    }
    for (const folded of fold(char)) {
      text += folded;
      map.push(index);
    }
  }

  if (text.endsWith(' ')) {
    text = text.slice(0, -1);
    map.pop();
  }
  map.push(original.length);
  return { text, map };
}

export function normalizeText(original: string): string {
  return normalize(original).text;
}

function kindOf(text: string): TokenKind {
  const first = text.charCodeAt(0);
  if (first >= 97 && first <= 122) return 'word';
  if (first >= 48 && first <= 57) return 'number';
  return 'symbol';
}

export function tokenize(normalized: NormalizedText): Token[] {
  const tokens: Token[] = [];
  for (const match of normalized.text.matchAll(TOKEN_PATTERN)) {
    const text = match[0];
    const nStart = match.index;
    const nEnd = nStart + text.length;
    tokens.push({
      text,
      kind: kindOf(text),
      start: normalized.map[nStart],
      end: normalized.map[nEnd - 1] + 1,
      nStart,
      nEnd,
    });
  }
  return tokens;
}

export function tokenizeText(original: string): Token[] {
  return tokenize(normalize(original));
}
