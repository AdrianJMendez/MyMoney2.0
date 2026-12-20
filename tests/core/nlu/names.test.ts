import { buildNameEntries, findNames } from '@/core/nlu/extractors/names';
import { tokenizeText } from '@/core/nlu/normalize';

const none = () => false;
const entries = buildNameEntries([
  { id: 'marta', name: 'Doña Marta' },
  { id: 'colonia', name: 'La Colonia' },
  { id: 'chepe', name: 'Don Chepe' },
  { id: 'xmas', name: 'Navidad 2026' },
]);

function ids(text: string) {
  return findNames(tokenizeText(text), entries, none).map((match) => match.id);
}

describe('findNames', () => {
  it('matches whole names, accents and case aside', () => {
    expect(ids('compré harina en LA COLONIA')).toEqual(['colonia']);
  });

  it('matches a person without the courtesy title, and swallows the title when said', () => {
    expect(ids('Marta ya pagó')).toEqual(['marta']);
    const [match] = findNames(tokenizeText('le vendí a doña Marta'), entries, none);
    expect(match).toEqual(expect.objectContaining({ id: 'marta', tokenStart: 3, tokenEnd: 5 }));
    expect(ids('le compramos a Don Chepe')).toEqual(['chepe']);
  });

  it('ignores the year in an event name', () => {
    expect(ids('cerramos navidad')).toEqual(['xmas']);
  });

  it('skips taken tokens', () => {
    expect(findNames(tokenizeText('marta'), entries, () => true)).toEqual([]);
  });
});
