import { addDays, daysInMonth, parseIsoDate, toIsoDate, weekdayOf } from '../../domain/dates';
import { WEEKDAYS } from '../lexicon.es-HN';
import type { Token, TokenFilter } from '../types';

export interface FutureMatch {
  /** "para el sábado" is a delivery day; "nos paga el viernes" is a payment day. */
  role: 'deliver' | 'due';
  date: string;
  tokenStart: number;
  tokenEnd: number;
}

const PAY_WORDS = new Set(['paga', 'pagara', 'pague', 'pagan', 'pagaran', 'cancela', 'abona']);
const LINKS = new Set(['el', 'la', 'este', 'esta', 'proximo', 'dia']);

function isWord(token: Token | undefined, text: string): boolean {
  return token?.kind === 'word' && token.text === text;
}

/** The next day strictly after today that is that weekday or that day of the month. */
function nextWeekday(today: string, weekday: number): string {
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7 || 7);
}

function nextDayOfMonth(today: string, day: number): string | null {
  let { year, month } = parseIsoDate(today);
  for (let attempt = 0; attempt < 13; attempt++) {
    if (day <= daysInMonth(year, month)) {
      const candidate = toIsoDate({ year, month, day });
      if (candidate > today) return candidate;
    }
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
  }
  return null;
}

/** A day after the cue word: "el sábado", "mañana", "el 24". */
function dayAt(
  tokens: Token[],
  index: number,
  today: string,
): { date: string; end: number } | null {
  let cursor = index;
  while (tokens[cursor]?.kind === 'word' && LINKS.has(tokens[cursor].text)) cursor += 1;
  const token = tokens[cursor];
  if (!token) return null;

  if (isWord(token, 'pasado') && isWord(tokens[cursor + 1], 'manana')) {
    return { date: addDays(today, 2), end: cursor + 2 };
  }
  if (isWord(token, 'manana')) return { date: addDays(today, 1), end: cursor + 1 };
  if (isWord(token, 'hoy')) return { date: today, end: cursor + 1 };

  const weekday = token.kind === 'word' ? WEEKDAYS.get(token.text) : undefined;
  if (weekday !== undefined) return { date: nextWeekday(today, weekday), end: cursor + 1 };

  // "para el 24", but not "para el pastel de 350" or "para el 24 de 300 lempiras".
  if (token.kind === 'number' && /^\d{1,2}$/.test(token.text) && cursor > index) {
    const date = nextDayOfMonth(today, Number(token.text));
    if (date) return { date, end: cursor + 1 };
  }
  return null;
}

/** The first future day in the phrase: when to deliver an order or when the customer pays. */
export function extractFuture(
  tokens: Token[],
  today: string,
  isTaken: TokenFilter,
): FutureMatch | null {
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.kind !== 'word' || isTaken(index)) continue;
    const role = token.text === 'para' ? 'deliver' : PAY_WORDS.has(token.text) ? 'due' : null;
    if (!role) continue;
    const day = dayAt(tokens, index + 1, today);
    if (!day) continue;
    let free = true;
    for (let used = index; used < day.end; used++) free &&= !isTaken(used);
    if (free) return { role, date: day.date, tokenStart: index, tokenEnd: day.end };
  }
  return null;
}
