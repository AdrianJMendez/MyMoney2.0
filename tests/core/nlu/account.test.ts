import type { Account } from '@/core/domain';
import { buildAliasEntries, extractAccounts } from '@/core/nlu/extractors/account';
import { tokenizeText } from '@/core/nlu/normalize';

import { accountsFixture as corpusContext } from './accounts-fixture';

const none = () => false;
const places = new Set(['casa', 'trabajo', 'universidad']);
const isProtected = (word: string) => places.has(word);
const entries = buildAliasEntries(corpusContext.accounts, corpusContext.aliases);

function mentions(text: string) {
  return extractAccounts(tokenizeText(text), entries, none, isProtected);
}

function ids(text: string) {
  return mentions(text).map((mention) => mention.accountId);
}

describe('buildAliasEntries', () => {
  it('uses the account name as an alias even without an alias row', () => {
    const accounts: Account[] = [
      {
        id: 'nomina',
        name: 'Cuenta Nómina',
        type: 'bank',
        archived: false,
      },
    ];
    const built = buildAliasEntries(accounts, []);

    expect(extractAccounts(tokenizeText('pague 50 con cuenta nomina'), built, none, none)).toEqual([
      expect.objectContaining({ accountId: 'nomina', role: 'payment', fuzzy: false }),
    ]);
  });

  it('ignores archived accounts', () => {
    const accounts = corpusContext.accounts.map((account) =>
      account.id === 'bac' ? { ...account, archived: true } : account,
    );
    const built = buildAliasEntries(accounts, corpusContext.aliases);

    expect(extractAccounts(tokenizeText('gaste 50 con bac'), built, none, none)).toEqual([]);
  });
});

describe('extractAccounts', () => {
  it('finds an account written as an uppercase suffix', () => {
    expect(ids('compre boletas por 1059 CUENTA BAC')).toEqual(['bac']);
    expect(ids('le di 1200 lempiras EFECTIVO')).toEqual(['cash']);
  });

  it('treats generic words around the name as optional', () => {
    const [mention] = mentions('una pizza de 200 TARJETA DEBITO DE BAC');

    expect(mention).toMatchObject({ accountId: 'bac', role: 'none', labelStart: 4, tokenEnd: 8 });
  });

  it('prefers the longest alias when names overlap', () => {
    expect(ids('por 200 lempiras TARJETA ATLANTIDA')).toEqual(['atlantida_card']);
    expect(ids('por 900 lempiras CUENTA ATLANTIDA')).toEqual(['atlantida']);
  });

  it('matches misspellings within the allowed distance', () => {
    expect(mentions('a la casa Ficosha')).toEqual([
      expect.objectContaining({ accountId: 'ficohsa', fuzzy: true }),
    ]);
    expect(mentions('de cuenta ficohasa')).toEqual([
      expect.objectContaining({ accountId: 'ficohsa', fuzzy: true, role: 'source' }),
    ]);
    expect(mentions('de la cuenta atlantid')).toEqual([
      expect.objectContaining({ accountId: 'atlantida', fuzzy: true, role: 'source' }),
    ]);
  });

  it('marks exact matches as not fuzzy', () => {
    expect(mentions('con bac')[0].fuzzy).toBe(false);
  });

  it('never matches short aliases approximately', () => {
    expect(ids('pague 50 de bus')).toEqual([]);
    expect(ids('gaste 50 en bar')).toEqual([]);
  });

  it('accepts a seeded misheard alias', () => {
    expect(ids('pague 50 con vac')).toEqual(['bac']);
  });

  it('does not confuse places with accounts', () => {
    expect(ids('un taxi del trabajo a la casa')).toEqual([]);
    expect(ids('desde la universidad a la casa')).toEqual([]);
  });

  it('reads the role from the preposition', () => {
    expect(mentions('transferi 200 de cuenta ficohsa a efectivo')).toEqual([
      expect.objectContaining({ accountId: 'ficohsa', role: 'source' }),
      expect.objectContaining({ accountId: 'cash', role: 'destination' }),
    ]);
    expect(mentions('gaste 100 con tarjeta bac')[0]).toMatchObject({ role: 'payment' });
    expect(mentions('deposite 2000 en cuenta bac')[0]).toMatchObject({ role: 'payment' });
    expect(mentions('gaste 3000 desde cuenta ficohsa')[0]).toMatchObject({ role: 'source' });
    expect(mentions('me cayo el salario a la cuenta ficohsa')[0]).toMatchObject({
      role: 'destination',
    });
  });

  it('claims the preposition and qualifiers as part of the phrase', () => {
    const [mention] = mentions('gaste 100 de la cuenta atlantida hoy');

    expect(mention).toMatchObject({ tokenStart: 2, labelStart: 4, tokenEnd: 6 });
  });

  it('reports the same account twice when it is mentioned twice', () => {
    expect(ids('gaste 54 lempiras de efectivo en copias EFECTIVO')).toEqual(['cash', 'cash']);
  });

  it('keeps an exact alias ahead of a longer approximate one', () => {
    const [mention] = mentions('gaste 54 lempiras de efectivo');

    expect(mention).toMatchObject({ accountId: 'cash', fuzzy: false, role: 'source' });
  });

  it('skips tokens claimed by other extractors', () => {
    const tokens = tokenizeText('compre en bac');
    const taken = (index: number) => index === 2;

    expect(extractAccounts(tokens, entries, taken, isProtected)).toEqual([]);
  });

  it('reports "el banco" as a generic account to resolve later', () => {
    const found = mentions('transfiero 500 del banco a efectivo');

    expect(found).toEqual([
      expect.objectContaining({ generic: true, role: 'source' }),
      expect.objectContaining({ accountId: 'cash', generic: false, role: 'destination' }),
    ]);
    expect(found[0].accountId).toBeUndefined();
  });
});
