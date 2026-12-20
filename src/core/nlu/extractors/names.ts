import { HONORIFICS } from '../lexicon.es-HN';
import { tokenizeText } from '../normalize';
import type { Token, TokenFilter } from '../types';

export interface NameEntry {
  id: string;
  name: string;
  /** The words to match: no courtesy title and no numbers ("Navidad 2026" → navidad). */
  words: string[];
}

export interface NameMatch {
  id: string;
  name: string;
  /** The courtesy title is included when it was said. */
  tokenStart: number;
  tokenEnd: number;
}

/** Customers, suppliers, places and events: anything the phrase names by its words. */
export function buildNameEntries(items: readonly { id: string; name: string }[]): NameEntry[] {
  return (
    items
      .map((item) => {
        const words = tokenizeText(item.name)
          .filter((token) => token.kind === 'word')
          .map((token) => token.text);
        const bare = words.filter((word) => !HONORIFICS.has(word));
        return { id: item.id, name: item.name, words: bare.length > 0 ? bare : words };
      })
      .filter((entry) => entry.words.length > 0)
      // Longest first, so "La Colonia" wins over a shorter name inside it.
      .sort((a, b) => b.words.length - a.words.length)
  );
}

/** Every named thing in the phrase, in order. Each token belongs to one name at most. */
export function findNames(
  tokens: Token[],
  entries: NameEntry[],
  isTaken: TokenFilter,
): NameMatch[] {
  const used = new Array<boolean>(tokens.length).fill(false);
  const matches: NameMatch[] = [];
  const free = (index: number) =>
    index >= 0 && index < tokens.length && !used[index] && !isTaken(index);

  for (const entry of entries) {
    for (let start = 0; start + entry.words.length <= tokens.length; start++) {
      const fits = entry.words.every(
        (word, offset) => free(start + offset) && tokens[start + offset].text === word,
      );
      if (!fits) continue;
      const end = start + entry.words.length;
      const titled = free(start - 1) && HONORIFICS.has(tokens[start - 1].text);
      const tokenStart = titled ? start - 1 : start;
      for (let index = tokenStart; index < end; index++) used[index] = true;
      matches.push({ id: entry.id, name: entry.name, tokenStart, tokenEnd: end });
    }
  }
  return matches.sort((a, b) => a.tokenStart - b.tokenStart);
}
