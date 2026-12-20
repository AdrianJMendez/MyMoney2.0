import { err, ok, type Cents, type Result } from '../domain';
import type { Token } from './types';

const SMALL = new Map<string, number>([
  ['un', 1],
  ['uno', 1],
  ['una', 1],
  ['dos', 2],
  ['tres', 3],
  ['cuatro', 4],
  ['cinco', 5],
  ['seis', 6],
  ['siete', 7],
  ['ocho', 8],
  ['nueve', 9],
  ['diez', 10],
  ['once', 11],
  ['doce', 12],
  ['trece', 13],
  ['catorce', 14],
  ['quince', 15],
  ['dieciseis', 16],
  ['diecisiete', 17],
  ['dieciocho', 18],
  ['diecinueve', 19],
  ['veinte', 20],
  ['veintiun', 21],
  ['veintiuno', 21],
  ['veintiuna', 21],
  ['veintidos', 22],
  ['veintitres', 23],
  ['veinticuatro', 24],
  ['veinticinco', 25],
  ['veintiseis', 26],
  ['veintisiete', 27],
  ['veintiocho', 28],
  ['veintinueve', 29],
]);

const TENS = new Map<string, number>([
  ['treinta', 30],
  ['cuarenta', 40],
  ['cincuenta', 50],
  ['sesenta', 60],
  ['setenta', 70],
  ['ochenta', 80],
  ['noventa', 90],
]);

const HUNDREDS = new Map<string, number>([
  ['cien', 100],
  ['ciento', 100],
  ['doscientos', 200],
  ['doscientas', 200],
  ['trescientos', 300],
  ['trescientas', 300],
  ['cuatrocientos', 400],
  ['cuatrocientas', 400],
  ['quinientos', 500],
  ['quinientas', 500],
  ['seiscientos', 600],
  ['seiscientas', 600],
  ['setecientos', 700],
  ['setecientas', 700],
  ['ochocientos', 800],
  ['ochocientas', 800],
  ['novecientos', 900],
  ['novecientas', 900],
]);

// "un taxi" and "una pizza" are articles, not the number one.
const ARTICLES = new Set(['un', 'uno', 'una']);
const THOUSAND = 'mil';
const MILLION = new Set(['millon', 'millones']);

export interface ParsedNumber {
  cents: Cents;
  /** The format can be read in more than one way, e.g. "1.059". */
  suspicious: boolean;
}

export interface NumberMatch extends ParsedNumber {
  /** Tokens used. */
  length: number;
  fromWords: boolean;
}

export function isNumberWord(word: string): boolean {
  return (
    SMALL.has(word) ||
    TENS.has(word) ||
    HUNDREDS.has(word) ||
    word === THOUSAND ||
    MILLION.has(word)
  );
}

// Built from digit strings so that no float ever touches the amount.
function toCents(
  units: string,
  fraction: string,
  suspicious: boolean,
): Result<ParsedNumber, 'invalid-number'> {
  const cents = Number(units) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? ok({ cents, suspicious }) : err('invalid-number');
}

/** Reads digits with "," as thousands separator and "." as decimal separator. */
export function parseNumericText(text: string): Result<ParsedNumber, 'invalid-number'> {
  if (/^\d+$/.test(text)) return toCents(text, '', false);
  if (/^\d{1,3}(?:,\d{3})+$/.test(text)) return toCents(text.replaceAll(',', ''), '', false);

  const decimal = /^(\d+|\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/.exec(text);
  if (decimal) return toCents(decimal[1].replaceAll(',', ''), decimal[2], false);

  // "1.059" is 1059 in the format speech engines often use; flag it so the user confirms.
  if (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(text)) return toCents(text.replaceAll('.', ''), '', true);

  const commaDecimal = /^(\d+),(\d{1,2})$/.exec(text);
  if (commaDecimal) return toCents(commaDecimal[1], commaDecimal[2], false);

  const extraDecimals = /^(\d+)\.(\d{2})(\d)\d*$/.exec(text);
  if (extraDecimals) {
    const rounded = toCents(extraDecimals[1], extraDecimals[2], true);
    if (!rounded.ok) return rounded;
    const roundUp = Number(extraDecimals[3]) >= 5 ? 1 : 0;
    return ok({ cents: rounded.value.cents + roundUp, suspicious: true });
  }

  return err('invalid-number');
}

function matchWords(tokens: Token[], start: number): { value: number; length: number } | null {
  let total = 0;
  let group = 0;
  let length = 0;
  let usedThousand = false;
  let usedMillion = false;
  let lastWasTens = false;
  let onlyArticles = true;
  let index = start;

  while (index < tokens.length) {
    const token = tokens[index];
    if (token.kind !== 'word') break;
    const word = token.text;
    const small = SMALL.get(word);
    const tens = TENS.get(word);
    const hundreds = HUNDREDS.get(word);

    if (small !== undefined) {
      if (group % 100 !== 0) break;
      group += small;
      lastWasTens = false;
      if (!ARTICLES.has(word)) onlyArticles = false;
    } else if (tens !== undefined) {
      if (group % 100 !== 0) break;
      group += tens;
      lastWasTens = true;
      onlyArticles = false;
    } else if (hundreds !== undefined) {
      if (group !== 0) break;
      group += hundreds;
      lastWasTens = false;
      onlyArticles = false;
    } else if (word === 'y' && lastWasTens) {
      // "treinta y cinco": the only place where "y" belongs to the number.
      const next = tokens[index + 1];
      const unit = next?.kind === 'word' ? SMALL.get(next.text) : undefined;
      if (unit === undefined || unit > 9) break;
      group += unit;
      lastWasTens = false;
      index += 2;
      length += 2;
      continue;
    } else if (word === THOUSAND) {
      if (usedThousand) break;
      total += (group === 0 ? 1 : group) * 1000;
      group = 0;
      usedThousand = true;
      lastWasTens = false;
      onlyArticles = false;
    } else if (MILLION.has(word)) {
      if (usedMillion || usedThousand) break;
      total += (group === 0 ? 1 : group) * 1_000_000;
      group = 0;
      usedMillion = true;
      lastWasTens = false;
      onlyArticles = false;
    } else {
      break;
    }
    index += 1;
    length += 1;
  }

  if (length === 0 || onlyArticles) return null;
  return { value: total + group, length };
}

/** Reads the number that starts at token `index`, written with digits or with words. */
export function matchNumber(tokens: Token[], index: number): NumberMatch | null {
  const token = tokens[index];
  if (!token) return null;

  if (token.kind === 'word') {
    const words = matchWords(tokens, index);
    if (!words) return null;
    return { cents: words.value * 100, length: words.length, fromWords: true, suspicious: false };
  }
  if (token.kind !== 'number') return null;

  const parsed = parseNumericText(token.text);
  if (!parsed.ok) return null;
  let cents = parsed.value.cents;
  let length = 1;

  const next = tokens[index + 1];
  if (next?.kind === 'word') {
    if (next.text === 'k' && next.nStart === token.nEnd) {
      cents *= 1000;
      length = 2;
    } else if (next.text === THOUSAND) {
      cents *= 1000;
      length = 2;
      const rest = matchWords(tokens, index + 2);
      if (rest && rest.value < 1000) {
        cents += rest.value * 100;
        length += rest.length;
      }
    } else if (MILLION.has(next.text)) {
      cents *= 1_000_000;
      length = 2;
    }
  }

  if (!Number.isSafeInteger(cents)) return null;
  return { cents, length, fromWords: false, suspicious: parsed.value.suspicious };
}

const MONEY_INPUT = /^(-)?\s*(?:lps\.?|l\.?|\$)?\s*([\d.,]+)$/i;

/**
 * Reads an amount typed into a form field ("L 1,059.89", "-900"). Stricter than the
 * phrase parser: an empty field is zero, and formats that could be read two ways
 * ("1.059") are rejected instead of guessed.
 */
export function parseMoneyInput(text: string): Result<Cents, 'invalid-amount'> {
  const trimmed = text.trim();
  if (trimmed.length === 0) return ok(0);

  const match = MONEY_INPUT.exec(trimmed);
  if (!match) return err('invalid-amount');
  const parsed = parseNumericText(match[2]);
  if (!parsed.ok || parsed.value.suspicious) return err('invalid-amount');

  const { cents } = parsed.value;
  return ok(match[1] && cents !== 0 ? -cents : cents);
}
