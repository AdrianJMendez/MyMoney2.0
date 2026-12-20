import { distance } from 'fastest-levenshtein';

import type { Account } from '../../domain';
import { tokenizeText } from '../normalize';
import type { Token, TokenFilter } from '../types';

export type AccountRole = 'source' | 'destination' | 'payment' | 'none';

export interface AliasEntry {
  words: string[];
  /** Letters in the alias, which decide how much misspelling is tolerated. */
  letters: number;
  accountId: string;
  hits: number;
}

export interface AccountMention {
  /** Undefined when the phrase names a generic bank ("el banco") still to be resolved. */
  accountId?: string;
  generic: boolean;
  role: AccountRole;
  fuzzy: boolean;
  /** First token of the phrase, role preposition included. */
  tokenStart: number;
  /** First token of the label: the alias plus qualifiers such as "cuenta". */
  labelStart: number;
  tokenEnd: number;
}

// Generic words people put around an account name: "TARJETA DEBITO DE BAC".
export const ACCOUNT_QUALIFIERS = new Set(['cuenta', 'tarjeta', 'debito', 'credito']);
const QUALIFIER_LINKS = new Set(['de', 'del']);
const ARTICLES = new Set(['la', 'el', 'mi', 'mis', 'los', 'las']);
const GENERIC_BANK = 'banco';
const ROLE_BY_PREPOSITION = new Map<string, AccountRole>([
  ['de', 'source'],
  ['del', 'source'],
  ['desde', 'source'],
  ['a', 'destination'],
  ['al', 'destination'],
  ['hacia', 'destination'],
  ['con', 'payment'],
  ['en', 'payment'],
  ['por', 'payment'],
]);
const MIN_FUZZY_LETTERS = 4;

function phonetic(word: string): string {
  return word.replaceAll('v', 'b').replaceAll('z', 's');
}

function maxDistance(letters: number): number {
  if (letters < MIN_FUZZY_LETTERS) return 0;
  return letters <= 6 ? 1 : 2;
}

/** The account name always works as an alias, with or without an alias row. */
export function buildAliasEntries(
  accounts: Account[],
  aliases: { alias: string; accountId: string; hits: number }[],
): AliasEntry[] {
  const active = new Set(
    accounts.filter((account) => !account.archived).map((account) => account.id),
  );
  const seen = new Set<string>();
  const entries: AliasEntry[] = [];

  const add = (label: string, accountId: string, hits: number): void => {
    if (!active.has(accountId)) return;
    const words = tokenizeText(label)
      .filter((token) => token.kind !== 'symbol')
      .map((token) => token.text);
    const key = `${accountId}|${words.join(' ')}`;
    if (words.length === 0 || seen.has(key)) return;
    seen.add(key);
    entries.push({ words, letters: words.join('').length, accountId, hits });
  };

  aliases.forEach((alias) => add(alias.alias, alias.accountId, alias.hits));
  accounts.forEach((account) => add(account.name, account.id, 0));
  return entries;
}

interface Candidate {
  entry: AliasEntry;
  start: number;
  end: number;
  distance: number;
}

/** Edit distance between an alias and the tokens at `start`, or null when they do not match. */
function matchDistance(
  tokens: Token[],
  start: number,
  entry: AliasEntry,
  isTaken: TokenFilter,
  isProtected: (word: string) => boolean,
): number | null {
  const allowed = maxDistance(entry.letters);
  let total = 0;
  for (let offset = 0; offset < entry.words.length; offset++) {
    const token = tokens[start + offset];
    const expected = entry.words[offset];
    if (token.kind === 'symbol' || isTaken(start + offset)) return null;
    // Spoken Spanish does not tell b from v or s from z: "Cuentavac" is "cuenta BAC".
    if (token.text === expected || phonetic(token.text) === phonetic(expected)) continue;
    // A known word ("casa") is never a misspelled alias ("cash").
    const canBeTypo =
      token.kind === 'word' && expected.length >= MIN_FUZZY_LETTERS && !isProtected(token.text);
    if (!canBeTypo) return null;
    total += distance(phonetic(token.text), phonetic(expected));
    if (total > allowed) return null;
  }
  return total;
}

function byPreference(a: Candidate, b: Candidate): number {
  const exactA = a.distance === 0 ? 0 : 1;
  const exactB = b.distance === 0 ? 0 : 1;
  return (
    exactA - exactB ||
    b.entry.words.length - a.entry.words.length ||
    a.distance - b.distance ||
    b.entry.hits - a.entry.hits ||
    a.start - b.start
  );
}

function isWord(token: Token | undefined, words: ReadonlySet<string>): boolean {
  return token?.kind === 'word' && words.has(token.text);
}

/** Grows a name leftwards over its qualifiers and finds the preposition that gives its role. */
function expand(
  tokens: Token[],
  nameStart: number,
  isFree: TokenFilter,
): { tokenStart: number; labelStart: number; role: AccountRole } {
  let labelStart = nameStart;
  for (;;) {
    const previous = labelStart - 1;
    if (isFree(previous) && isWord(tokens[previous], ACCOUNT_QUALIFIERS)) {
      labelStart = previous;
    } else if (
      isFree(previous) &&
      isFree(previous - 1) &&
      isWord(tokens[previous], QUALIFIER_LINKS) &&
      isWord(tokens[previous - 1], ACCOUNT_QUALIFIERS)
    ) {
      // "tarjeta de debito de bac": the "de" sits between qualifiers, it is not a role.
      labelStart = previous - 1;
    } else {
      break;
    }
  }

  let cursor = labelStart - 1;
  while (isFree(cursor) && isWord(tokens[cursor], ARTICLES)) cursor -= 1;
  const preposition = tokens[cursor];
  const role =
    isFree(cursor) && preposition?.kind === 'word'
      ? ROLE_BY_PREPOSITION.get(preposition.text)
      : undefined;
  return role
    ? { tokenStart: cursor, labelStart, role }
    : { tokenStart: labelStart, labelStart, role: 'none' };
}

export function extractAccounts(
  tokens: Token[],
  entries: AliasEntry[],
  isTaken: TokenFilter,
  isProtected: (word: string) => boolean,
): AccountMention[] {
  const candidates: Candidate[] = [];
  for (const entry of entries) {
    for (let start = 0; start + entry.words.length <= tokens.length; start++) {
      const found = matchDistance(tokens, start, entry, isTaken, isProtected);
      if (found !== null) {
        candidates.push({ entry, start, end: start + entry.words.length, distance: found });
      }
    }
  }
  candidates.sort(byPreference);

  const used = new Array<boolean>(tokens.length).fill(false);
  const isFree: TokenFilter = (index) =>
    index >= 0 && index < tokens.length && !used[index] && !isTaken(index);
  const claim = (start: number, end: number): void => {
    for (let index = start; index < end; index++) used[index] = true;
  };

  const names: { start: number; end: number; accountId?: string; fuzzy: boolean }[] = [];
  for (const candidate of candidates) {
    let free = true;
    for (let index = candidate.start; index < candidate.end; index++) {
      free = free && isFree(index);
    }
    if (!free) continue;
    claim(candidate.start, candidate.end);
    names.push({
      start: candidate.start,
      end: candidate.end,
      accountId: candidate.entry.accountId,
      fuzzy: candidate.distance > 0,
    });
  }
  tokens.forEach((token, index) => {
    if (isFree(index) && token.kind === 'word' && token.text === GENERIC_BANK) {
      claim(index, index + 1);
      names.push({ start: index, end: index + 1, fuzzy: false });
    }
  });

  // Names are all claimed before growing them, so qualifiers never swallow another account.
  names.sort((a, b) => a.start - b.start);
  return names.map((name) => {
    const { tokenStart, labelStart, role } = expand(tokens, name.start, isFree);
    claim(tokenStart, name.start);
    return {
      accountId: name.accountId,
      generic: name.accountId === undefined,
      role,
      fuzzy: name.fuzzy,
      tokenStart,
      labelStart,
      tokenEnd: name.end,
    };
  });
}
