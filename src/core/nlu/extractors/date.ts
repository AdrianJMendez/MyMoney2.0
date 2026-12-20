import {
  addDays,
  daysInMonth,
  parseIsoDate as parseIso,
  toIsoDate as toIso,
  weekdayOf,
} from '../../domain/dates';
import { MONTHS, WEEKDAYS } from '../lexicon.es-HN';
import type { Token, TokenFilter } from '../types';
import { HNL_WORDS, USD_WORDS } from './amount';

export interface DateMatch {
  /** yyyy-MM-dd */
  date: string;
  tokenStart: number;
  tokenEnd: number;
}

const RELATIVE_DAYS = new Map<string, number>([
  ['hoy', 0],
  ['ayer', -1],
  ['anteayer', -2],
  ['antier', -2],
  ['antayer', -2],
]);

/** The most recent date, today included, that falls on that day of the month. */
function mostRecentDayOfMonth(today: string, day: number): string | null {
  let { year, month } = parseIso(today);
  for (let attempt = 0; attempt < 13; attempt++) {
    const candidate = toIso({ year, month, day });
    if (day <= daysInMonth(year, month) && candidate <= today) return candidate;
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return null;
}

function dayNumber(token: Token | undefined): number | null {
  if (token?.kind !== 'number' || !/^\d{1,2}$/.test(token.text)) return null;
  const value = Number(token.text);
  return value >= 1 && value <= 31 ? value : null;
}

function isWord(token: Token | undefined, text: string): boolean {
  return token?.kind === 'word' && token.text === text;
}

/** "3 de noviembre", optionally followed by "de 2026". */
function dayAndMonthAt(tokens: Token[], index: number, today: string): DateMatch | null {
  const day = dayNumber(tokens[index]);
  const monthToken = tokens[index + 2];
  const month = monthToken?.kind === 'word' ? MONTHS.get(monthToken.text) : undefined;
  if (day === null || !isWord(tokens[index + 1], 'de') || month === undefined) return null;

  const yearToken = tokens[index + 4];
  const hasYear =
    (isWord(tokens[index + 3], 'de') || isWord(tokens[index + 3], 'del')) &&
    yearToken?.kind === 'number' &&
    /^\d{4}$/.test(yearToken.text);
  let year = hasYear ? Number(yearToken.text) : parseIso(today).year;
  if (!hasYear && toIso({ year, month, day }) > today) year -= 1;
  if (day > daysInMonth(year, month)) return null;

  return {
    date: toIso({ year, month, day }),
    tokenStart: index,
    tokenEnd: index + (hasYear ? 5 : 3),
  };
}

/** "el 15" / "el dia 15", unless what follows shows the number is money. */
function dayOfMonthAt(tokens: Token[], index: number, today: string): DateMatch | null {
  if (!isWord(tokens[index], 'el')) return null;
  const numberIndex = isWord(tokens[index + 1], 'dia') ? index + 2 : index + 1;
  const day = dayNumber(tokens[numberIndex]);
  if (day === null) return null;

  const next = tokens[numberIndex + 1];
  const isMoney =
    next?.kind === 'word' &&
    (HNL_WORDS.has(next.text) ||
      USD_WORDS.has(next.text) ||
      next.text === 'mil' ||
      next.text === 'k');
  if (isMoney) return null;

  const date = mostRecentDayOfMonth(today, day);
  return date ? { date, tokenStart: index, tokenEnd: numberIndex + 1 } : null;
}

function matchAt(tokens: Token[], index: number, today: string): DateMatch | null {
  const token = tokens[index];
  const startsWithArticle = isWord(token, 'el');
  const afterArticle = startsWithArticle ? index + 1 : index;

  const dayAndMonth = dayAndMonthAt(tokens, afterArticle, today);
  if (dayAndMonth) return { ...dayAndMonth, tokenStart: index };

  if (
    isWord(token, 'antes') &&
    isWord(tokens[index + 1], 'de') &&
    isWord(tokens[index + 2], 'ayer')
  ) {
    return { date: addDays(today, -2), tokenStart: index, tokenEnd: index + 3 };
  }

  if (token.kind === 'word') {
    const offset = RELATIVE_DAYS.get(token.text);
    if (offset !== undefined) {
      return { date: addDays(today, offset), tokenStart: index, tokenEnd: index + 1 };
    }
  }

  const weekdayToken = tokens[afterArticle];
  const weekday = weekdayToken?.kind === 'word' ? WEEKDAYS.get(weekdayToken.text) : undefined;
  if (weekday !== undefined) {
    // Always the last one that already happened; today is said as "hoy".
    const back = (weekdayOf(today) - weekday + 7) % 7 || 7;
    const end = isWord(tokens[afterArticle + 1], 'pasado') ? afterArticle + 2 : afterArticle + 1;
    return { date: addDays(today, -back), tokenStart: index, tokenEnd: end };
  }

  return dayOfMonthAt(tokens, index, today);
}

/** The first date mentioned in the phrase, if any. */
export function extractDate(
  tokens: Token[],
  today: string,
  isTaken: TokenFilter = () => false,
): DateMatch | null {
  for (let index = 0; index < tokens.length; index++) {
    const match = matchAt(tokens, index, today);
    if (!match) continue;
    let free = true;
    for (let used = match.tokenStart; used < match.tokenEnd; used++) free &&= !isTaken(used);
    if (free) return match;
  }
  return null;
}
